// Task 55, comportamentos 1 e 2: o disco do Lança-Serras.
import assert from 'node:assert/strict';
import test from 'node:test';
import { arena, ROLES, seconds } from './pack_weapons_5_range.js';

// Atira na horizontal, na linha dos olhos.
const fire = (game, z = -20) => { game.aim(0, 1.6, z); game.trigger(); };

for (const [role, id] of ROLES) {
  test(`T-55 comp. 1: o disco do ${role} atravessa os dois rivais da linha e fere 45 em cada`, async (t) => {
    const game = await arena(t, id, 'saw_launcher');
    game.put('c', 0, -10);
    fire(game);
    game.frames(seconds(0.6));
    assert.equal(game.health(), 55);
    assert.equal(game.health('c'), 55);
    assert.equal(game.discs().length, 1);
    assert.equal(game.health(id), 100, 'feriu o dono');
  });

  test(`T-55 comp. 1: o disco do ${role} voa a 32 m/s sem gravidade, nas duas telas`, async (t) => {
    const game = await arena(t, id, 'saw_launcher', { distance: 25 });
    game.put(game.targetId, 20, 0);
    fire(game);
    for (const peer of game.peers) assert.equal(game.discs(peer).length, 1, peer.id);
    const start = { ...game.discs()[0] };
    game.frames(32);
    const [disc] = game.discs();
    assert.ok(Math.abs(Math.hypot(disc.x - start.x, disc.z - start.z) - 16) < 0.6, `${disc.z - start.z}`);
    assert.ok(Math.abs(disc.y - start.y) < 0.01);
  });

  test(`T-55 comp. 1: o disco do ${role} fere uma vez entre quiques e some no 5º impacto`, async (t) => {
    const game = await arena(t, id, 'saw_launcher', { distance: 3 });
    game.wall({ z: [-7, -6] });
    game.wall({ z: [4, 5] });
    game.heal(500);
    let flips = 0;
    let way = -1;
    fire(game);
    game.frames(seconds(1.8), {}, () => {
      const [disc] = game.discs();
      if (disc && Math.sign(disc.vz) !== way) { way = Math.sign(disc.vz); flips++; }
    });
    assert.equal(flips, 4);
    assert.equal(game.discs().length, 0);
    assert.equal(game.health(), 500 - 5 * 45);
    assert.equal(game.health(id), 100, 'o disco voltou e feriu o dono');
  });

  test(`T-55 comp. 1: o disco do ${role} some aos 3 s`, async (t) => {
    const game = await arena(t, id, 'saw_launcher');
    game.put(game.targetId, 20, 0);
    game.wall({ z: [-30, -29] });
    game.wall({ z: [29, 30] });
    fire(game);
    game.frames(seconds(2.8));
    assert.equal(game.discs().length, 1);
    game.frames(seconds(0.3));
    for (const peer of game.peers) assert.equal(game.discs(peer).length, 0, peer.id);
  });

  for (const [surface, y, height] of [['chão', 0, null], ['teto', 4, [3, 4]]]) {
    test(`T-55 comp. 1: o disco do ${role} quica no ${surface}`, async (t) => {
      const game = await arena(t, id, 'saw_launcher');
      game.put(game.targetId, 20, 0);
      game.floor();
      if (height) game.wall({ y: height, z: [-20, -2] });
      game.aim(0, y, -5);
      game.trigger();
      const way = Math.sign(y - 1.6);
      let bounced = false;
      game.frames(20, {}, () => { bounced ||= Math.sign(game.discs()[0]?.vy) === -way; });
      assert.ok(bounced, 'não quicou');
      assert.equal(game.discs().length, 1);
    });
  }

  test(`T-55 comp. 1: o disco do ${role} não fere companheiro`, async (t) => {
    const game = await arena(t, id, 'saw_launcher');
    for (const peer of game.peers) for (const who of ['a', 'b']) peer.game.players.get(who).teamId = 1;
    game.put('c', 0, -10);
    fire(game);
    game.frames(seconds(0.6));
    assert.equal(game.health(), 100);
    assert.equal(game.health('c'), 55);
  });

  test(`T-55 comp. 2: o rival do ${role} destrói o disco com um tiro`, async (t) => {
    const game = await arena(t, id, 'saw_launcher');
    const foe = game.targetId;
    game.put(foe, 8, -6);
    // A arma do rival acabou de ser equipada: espera o primeiro intervalo de tiro.
    game.frames(12);
    fire(game, -30);
    game.frames(4);
    const [disc] = game.discs(game.peerOf(foe));
    game.aim(disc.x, disc.y, disc.z, foe);
    game.trigger(foe);
    game.frames(2);
    for (const peer of game.peers) assert.equal(game.discs(peer).length, 0, peer.id);
  });

  test(`T-55 comp. 2: o disco do ${role} fere a utilitária`, async (t) => {
    const game = await arena(t, id, 'saw_launcher');
    game.put(game.targetId, 20, 0);
    game.spawn('frag', { x: 0.18, y: 1.45, z: -8 });
    fire(game);
    game.frames(seconds(0.5), {}, () => game.hold({ x: 0.18, y: 1.45, z: -8 }));
    assert.equal(game.explosions().length, 1);
  });

  for (const [event, happen] of [
    ['a morte do dono', (game) => game.kill(id)],
    ['a troca de arma', (game) => game.equip('melee', 'knife')],
    ['a troca de mapa', (game) => game.changeMap()],
  ]) {
    test(`T-55 Nunca: ${event} não deixa disco do ${role}`, async (t) => {
      const game = await arena(t, id, 'saw_launcher');
      game.put(game.targetId, 20, 0);
      fire(game);
      game.frames(4);
      happen(game);
      game.frames(4);
      for (const peer of game.peers) assert.equal(game.discs(peer).length, 0, peer.id);
    });
  }
}
