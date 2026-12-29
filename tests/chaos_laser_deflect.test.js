// Task 63, comportamentos 6 a 8: o raio desvia granada, foguete e utilitária. O atirador está em [0, 0].
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { sentOf } from './fake_party_game.js';
import { FRAME, grenade, laser, player, pulse, putItem, ROLES, seconds } from './chaos_laser_range.js';

const SPOT = { x: 0.013, y: 1.2, z: -6 };

async function scene(t, id, z = -20) {
  const game = await laser(t, id);
  game.put(game.targetId, z === null ? 20 : 0, z ?? 0);
  return game;
}

function rocket(game, owner) {
  for (const peer of game.peers) {
    peer.game.world._geoCache ??= new Map();
    peer.game.world._matCache ??= new Map();
    peer.game.world.spawnRocket({ id: 'r', shooterId: owner, ownerDeaths: 0, weaponId: 'bazooka',
      origin: { x: 0, y: 1.2, z: -10 }, direction: { x: 1, y: 0, z: 0 }, speed: 0.5, splashRadius: 4.5,
      damage: 136, gravity: 0 });
  }
  game.frames(2);
  return (peer = game.peers[0]) => peer.game.world.rockets.get('r');
}

// Cosseno entre o movimento e a linha do olho ao alvo, no chão.
function along(vx, vz, spot, id, game) {
  const eye = player(game.peerOf(id), id).getEyePosition();
  const dx = spot.x - eye.x;
  const dz = spot.z - eye.z;
  return (vx * dx + vz * dz) / (Math.hypot(vx, vz) * Math.hypot(dx, dz));
}

const deaths = (game) => sentOf(game.peers[0], MSG.DEATH).filter((msg) => msg.victimId === game.targetId);
const exploded = (game, type) => sentOf(game.peers[0], type).length;

for (const [role, id] of ROLES) {
  test(`T-63 comp. 6: o raio do ${role} joga a granada a 35 m/s na direção do raio, sem estourar`, async (t) => {
    const game = await scene(t, id);
    const bomb = grenade(game, SPOT);
    game.aim(SPOT.x, SPOT.y, SPOT.z);
    pulse(game);
    for (const peer of game.peers) {
      const item = bomb.get(peer);
      assert.ok(item, `a granada sumiu em ${peer.id}`);
      assert.ok(item.z < SPOT.z - 1.5, `andou pouco em ${peer.id}: ${item.z}`);
    }
    const { vx, vz, shooterId } = bomb.get();
    assert.ok(Math.hypot(vx, vz) >= 34, `velocidade ${Math.hypot(vx, vz)}`);
    assert.ok(along(vx, vz, SPOT, id, game) > 0.95, 'direção errada');
    assert.equal(shooterId, id);
    assert.equal(exploded(game, MSG.GRENADE_EXPLODE), 0);
  });

  test(`T-63 comp. 7: o desvio do ${role} não reinicia o prazo da granada`, async (t) => {
    const game = await scene(t, id, null);
    grenade(game, SPOT, { fuse: 1, wait: 30 });
    game.aim(SPOT.x, SPOT.y, SPOT.z);
    pulse(game);
    assert.equal(exploded(game, MSG.GRENADE_EXPLODE), 0, 'estourou no desvio');
    // Passaram 34 quadros (0,53 s): faltam 0,47 s do prazo de 1 s.
    game.frames(seconds(0.7));
    assert.equal(exploded(game, MSG.GRENADE_EXPLODE), 1);
  });

  for (const deflect of [true, false]) {
    test(`T-63 comp. 7: ${deflect ? `a granada desviada pelo ${role} conta a eliminação para ele`
      : `controle, sem o raio do ${role} a morte é de quem jogou`}`, async (t) => {
      const game = await scene(t, id, -12);
      const bomb = grenade(game, SPOT, { owner: game.targetId, fuse: 1 });
      game.heal(1);
      if (deflect) {
        game.aim(SPOT.x, SPOT.y, SPOT.z);
        pulse(game);
      }
      // A granada volta para os pés de quem jogou.
      game.frames(seconds(1), {}, () => game.peers.forEach((peer) => {
        const item = bomb.get(peer);
        if (item) Object.assign(item, { x: 0, y: 0.3, z: -11.5, vx: 0, vy: 0, vz: 0 });
      }));
      assert.equal(deaths(game).length, 1);
      assert.equal(deaths(game)[0].attackerId, deflect ? id : game.targetId);
    });
  }

  test(`T-63 comp. 6: o raio do ${role} manda o foguete reto na direção nova, a 35 m/s`, async (t) => {
    const game = await scene(t, id, null);
    const shell = rocket(game, game.targetId);
    const spot = { x: shell().x, y: 1.2, z: -10 };
    game.aim(spot.x, spot.y, spot.z);
    pulse(game);
    for (const peer of game.peers) {
      const start = { ...shell(peer) };
      assert.ok(start.shooterId === id, `dono em ${peer.id}: ${start.shooterId}`);
    }
    const before = game.peers.map((peer) => ({ ...shell(peer) }));
    game.frames(8);
    game.peers.forEach((peer, i) => {
      const now = shell(peer);
      assert.ok(now, `o foguete sumiu em ${peer.id}`);
      const [dx, dy, dz] = ['x', 'y', 'z'].map((key) => now[key] - before[i][key]);
      const velocity = Math.hypot(dx, dy, dz) / (8 * FRAME);
      assert.ok(velocity >= 33, `velocidade em ${peer.id}: ${velocity}`);
      assert.ok(along(dx, dz, spot, id, game) > 0.95, `direção em ${peer.id}`);
      assert.ok(Math.abs(dy) < 0.6, `não foi reto: ${dy}`);
    });
    assert.equal(exploded(game, MSG.ROCKET_EXPLODE), 0);
  });

  test(`T-63 comp. 7: o foguete devolvido pelo ${role} mata quem jogou e conta para ele`, async (t) => {
    const game = await scene(t, id, -20);
    const shell = rocket(game, game.targetId);
    game.heal(5);
    game.aim(shell().x, 1.2, -10);
    pulse(game);
    game.frames(seconds(1));
    assert.equal(deaths(game).length, 1);
    assert.equal(deaths(game)[0].attackerId, id);
  });

  for (const shoot of [true, false]) {
    test(`T-63 comp. 8: ${shoot ? `o raio do ${role} empurra a Galinha-Bomba`
      : `controle, sem o raio do ${role} a Galinha-Bomba vem para cima`}`, async (t) => {
      const game = await scene(t, id, null);
      const chicken = putItem(game, 'chicken_bomb', 0, -8, { ownerId: game.targetId });
      const start = chicken().z;
      game.aim(chicken().x, chicken().y + 0.35, chicken().z);
      if (shoot) pulse(game);
      else game.frames(4);
      game.frames(seconds(0.2));
      assert.ok(chicken(), 'a galinha sumiu');
      const moved = chicken().z - start;
      assert.ok(shoot ? moved < -2 : moved > 0.5, `andou ${moved}`);
    });
  }

  for (const [item, health] of [['c4', 30], ['instant_wall', 300]]) {
    test(`T-63 comp. 8: o ${item} preso não se move e leva 8 de dano do ${role}`, async (t) => {
      const game = await scene(t, id, null);
      const placed = putItem(game, item, 0, -4);
      const { x, y, z } = placed();
      game.aim(0, item === 'c4' ? 0.1 : 1.3, -4);
      pulse(game);
      game.frames(seconds(0.3));
      assert.deepEqual([placed().x, placed().y, placed().z], [x, y, z]);
      assert.equal(placed().health, health - 8);
    });
  }
}
