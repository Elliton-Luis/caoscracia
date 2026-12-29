// Task 67, comportamentos 5 a 8: a Pistola Clarão. O atirador está em [0, 0] e o rival em [0, -6].
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS } from '../src/config.js';
import { putItem, shielded } from './fight_changers_range.js';
import { player, ready, ROLES, run, seconds, setAll } from './task67_range.js';

async function flash(t, id, { build = () => {} } = {}) {
  const game = await ready(t, id, 'flash_pistol');
  const victim = game.peerOf(game.targetId);
  build(game);
  game.aim(0, 1, -6);
  // Branco na tela de "peer": o último valor que o jogo pediu.
  const white = (peer = victim) => peer.ui.filter(([name]) => name === 'setFlashBlind').at(-1)?.[1] ?? 0;
  let clock = 0;
  const at = (ms) => {
    run(victim, ms - clock);
    clock = ms;
    return white();
  };
  const shoot = () => { game.trigger(); game.frames(2); };
  return { ...game, victim, white, at, shoot };
}

for (const [role, id] of ROLES) {
  test(`T-67 comp. 5: o tiro do ${role} deixa o rival com a tela branca por 3 s e a visão volta em até 1 s`, async (t) => {
    const game = await flash(t, id);
    game.shoot();
    assert.ok(game.health() < 100, 'controle: não acertou');
    assert.equal(game.at(100), 1);
    assert.equal(game.at(1500), 1);
    assert.equal(game.at(2850), 1, 'clareou antes de 3 s');
    const fading = game.at(3300);
    assert.ok(fading < 1, `ainda todo branco a 3,3 s: ${fading}`);
    assert.equal(game.at(4150), 0);
    assert.equal(game.white(game.peerOf(id)), 0, 'quem atirou ficou cego');
  });

  test(`T-67 comp. 6: o rival do ${role} de costas também fica cego`, async (t) => {
    const game = await flash(t, id, { build: (arena) => arena.peers.forEach((peer) => {
      player(peer, arena.targetId).yaw = Math.PI;
    }) });
    game.shoot();
    assert.equal(game.at(2850), 1);
  });

  test(`T-67 comp. 6: outro acerto do ${role} recomeça os 3 s e não soma tempo`, async (t) => {
    const game = await flash(t, id);
    game.shoot();
    assert.equal(game.at(2000), 1);
    game.frames(seconds(1.3));
    game.heal();
    game.shoot();
    assert.ok(game.health() < 100, 'controle: o 2º tiro não acertou');
    assert.equal(game.at(4700), 1, 'não recomeçou');
    assert.equal(game.at(6200), 0, 'somou tempo');
  });

  for (const [event, happen] of [['a morte', (game) => game.kill(game.targetId)],
    ['a troca de partida', ({ host, peers }) => {
      // O estande não monta um mundo novo: fica o mesmo.
      for (const peer of peers) peer.game._tearDownEndedMatch = () => {};
      host.game._hostEndMatch();
      host.game._hostPlayNextMatch({ map: 'same', objective: host.game._matchObjective, roomMode: host.game._roomMode });
    }],
    ['a troca de mapa', (game) => game.changeMap()]]) {
    test(`T-67 comp. 7: ${event} limpa a tela do rival do ${role}`, async (t) => {
      const game = await flash(t, id);
      game.shoot();
      assert.equal(game.at(500), 1, 'controle: não cegou');
      happen(game);
      game.frames(seconds(0.3));
      assert.equal(game.at(600), 0);
    });
  }

  // A granada explode 1 m à frente do rival, pelo mesmo caminho do pavio.
  for (const [source, blind] of [['a pistola', (game) => game.shoot()], ['a granada', (game) => {
    game.host.game._hostDetonateGrenade({ id: 'g', grenadeType: 'flash', shooterId: id }, { x: 0, y: 1.5, z: -7 });
    game.frames(2);
  }]]) {
    test(`T-67 comp. 7: o fim de partida limpa o clarão d${source} no rival do ${role}`, async (t) => {
      const game = await flash(t, id);
      blind(game);
      assert.equal(game.at(500), 1, 'controle: não cegou');
      game.host.game._hostEndMatch();
      game.frames(seconds(0.3));
      assert.equal(game.white(), 0, 'branco no fim da partida');
      assert.equal(game.at(600), 0, 'o branco voltou no quadro seguinte');
    });
  }

  test(`T-67 comp. 7: o renascimento do rival do ${role} começa com a tela limpa`, async (t) => {
    const game = await flash(t, id);
    game.shoot();
    game.kill(game.targetId);
    game.frames(seconds(12));
    assert.equal(player(game.host, game.targetId).alive, true, 'controle: não renasceu');
    assert.equal(game.at(100), 0);
  });

  for (const [name, build] of [
    ['o companheiro', (game) => { setAll(game, id, { teamId: 'blue' }); setAll(game, game.targetId, { teamId: 'blue' }); }],
    ['o protegido do respawn', (game) => setAll(game, game.targetId, { spawnProtectionTimer: 30, hasMovedSinceSpawn: false })],
    ['o rival na Bolha', (game) => { putItem(game, 'bubble', 0, -6); game.frames(10); }],
    ['o rival com o Escudo de frente', shielded],
    ['quem está longe de onde o tiro explode (task 72)', (game) => game.put(game.targetId, 8, -6)],
  ]) {
    // Controle: o "comp. 5", o mesmo tiro sem o impedimento.
    test(`T-67 comp. 8: o tiro do ${role} não cega ${name}`, async (t) => {
      const game = await flash(t, id, { build });
      game.shoot();
      assert.equal(game.at(100), 0);
    });
  }
}

test('T-67 comp. 5: o clarão dura o blindDuration da arma, 3 s', () => {
  assert.equal(WEAPONS.flash_pistol.blindDuration, 3);
});

