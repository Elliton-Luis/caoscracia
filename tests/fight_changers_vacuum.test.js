// Task 65, Aspirador: o que ele suga e o que cospe (comportamentos 7 e 8). Atirador em [0, 0], mira -z.
import assert from 'node:assert/strict';
import test from 'node:test';
import { listing } from './fight_changers_listing.js';
import { grenade } from './chaos_laser_range.js';
import { putItem, rocket, ROLES, seconds } from './fight_changers_range.js';
import { out, spit, suck, vac } from './fight_changers_vacuum_range.js';

const ID = 'vacuum_gun';
listing(ID, 'primary', { slot: 76, name: 'Aspirador' });

for (const [role, id] of ROLES) {
  for (const [name, spot, taken] of [['a 8 m', { x: 0, z: -8 }, true], ['a 11 m', { x: 0, z: -11 }, false],
    ['a 20 graus', { x: 2.7, z: -7.5 }, true], ['a 30 graus', { x: 4, z: -6.9 }, false]]) {
    test(`T-65 comp. 7: o ${role} ${taken ? '' : 'não '}suga a granada ${name}`, async (t) => {
      const game = await vac(t, id);
      const bomb = grenade(game, { ...spot, y: 1.2 });
      suck(game, 2.5);
      assert.deepEqual(game.peers.map((peer) => Boolean(bomb.get(peer))), [!taken, !taken]);
    });
  }

  test(`T-65 comp. 7: o ${role} não suga através de parede`, async (t) => {
    const game = await vac(t, id);
    game.wall({ x: [-10, 10], z: [-4, -3] });
    const bomb = grenade(game, { x: 0, y: 1.2, z: -6 });
    suck(game, 2);
    assert.ok(bomb.get().z < -5.9, `puxada: ${bomb.get().z}`);
  });

  test(`T-65 comp. 8: o ${role} cospe o último objeto na mira a 30 m/s, e ele passa a ser dele`, async (t) => {
    const game = await vac(t, id);
    for (const [key, type] of [['u', 'frag'], ['v', 'flash']]) {
      for (const peer of game.peers) {
        peer.game.world.spawnGrenade({ id: key, shooterId: 'c', grenadeType: type,
          origin: { x: 0, y: 1.2, z: -5 }, velocity: { x: 0, y: 0, z: 0 }, fuse: 30 });
      }
      suck(game, 1.5);
      assert.equal(out(game).length, 0, `controle: ${type} não entrou`);
    }
    for (const type of ['flash', 'frag']) {
      spit(game);
      const [item] = out(game);
      assert.equal(item?.grenadeType, type, 'saiu fora de ordem');
      assert.equal(item.shooterId, id);
      assert.ok(Math.abs(Math.hypot(item.vx, item.vz) - 30) < 3 && item.vz < -27, `${item.vx}, ${item.vz}`);
      assert.equal(game.peerOf(id).game._isAiming, false, 'aproximou a mira');
      game.peers.forEach((peer) => peer.game.world.grenades.clear());
      game.frames(seconds(0.3)); // dois cuspes seguidos não são o mesmo instante
    }
    spit(game);
    assert.equal(out(game).length, 0, 'saiu objeto do tanque vazio');
  });

  test(`T-65 comp. 7: o tanque do ${role} guarda 5 objetos, e o sexto fica fora`, async (t) => {
    const game = await vac(t, id);
    for (let i = 0; i < 6; i++) {
      for (const peer of game.peers) {
        peer.game.world.spawnGrenade({ id: `g${i}`, shooterId: 'c', grenadeType: 'frag',
          origin: { x: 0.1 * i, y: 1.2, z: -3 - 0.5 * i }, velocity: { x: 0, y: 0, z: 0 }, fuse: 30 });
      }
    }
    suck(game, 3);
    assert.deepEqual(game.peers.map((peer) => peer.game.world.grenades.size), [1, 1]);
  });

  test(`T-65 comp. 8: o prazo da granada do ${role} continua o que faltava, nunca menos de 0,6 s`, async (t) => {
    const game = await vac(t, id);
    const bomb = grenade(game, { x: 0, y: 1.2, z: -2 }, { fuse: 0.8, wait: 20 });
    suck(game, 0.2);
    assert.equal(bomb.get(), undefined, 'controle: não entrou');
    game.frames(seconds(1));
    assert.equal(game.booms(), 0, 'explodiu dentro do tanque');
    spit(game);
    game.frames(seconds(0.45));
    assert.equal(game.booms(), 0, 'explodiu antes de 0,6 s');
    game.frames(seconds(0.45));
    assert.equal(game.booms(), 1);
  });

  test(`T-65 comp. 7 e 8: o ${role} engole um foguete e cospe o mesmo na mira`, async (t) => {
    const game = await vac(t, id);
    rocket(game, { x: 0, y: 1.3, z: -6 }, { x: 1, y: 0, z: 0 });
    suck(game, 1.5);
    assert.deepEqual(game.peers.map((peer) => peer.game.world.rockets.size), [0, 0]);
    spit(game);
    for (const peer of game.peers) {
      const [shell] = peer.game.world.rockets.values();
      assert.ok(shell, `sem foguete em ${peer.id}`);
      assert.ok(shell.dz < -0.95 && shell.shooterId === id, `${shell.dz}, ${shell.shooterId}`);
    }
  });

  test(`T-65 comp. 7 e 8: o ${role} suga a Galinha-Bomba solta e cospe de volta, mas não o Muro`, async (t) => {
    const game = await vac(t, id);
    game.put(game.targetId, 20, 20);
    const wall = putItem(game, 'instant_wall', 1.5, -8);
    const chickens = putItem(game, 'chicken_bomb', 0, -5);
    game.aim(0, 0.4, -5);
    suck(game, 1.5);
    assert.deepEqual(game.peers.map((peer) => chickens(peer).length), [0, 0]);
    assert.deepEqual(game.peers.map((peer) => wall(peer).length), [1, 1], 'sugou o Muro');
    spit(game);
    assert.deepEqual(game.peers.map((peer) => chickens(peer).length), [1, 1]);
  });
}
