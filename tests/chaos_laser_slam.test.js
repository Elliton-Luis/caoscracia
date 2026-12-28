// Task 59, comportamentos 4, 6, 8, 10 e "Nunca" da batida. O rival está em [0, -6] e voa para -z.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { damagesOf, sentOf } from './fake_party_game.js';
import { face, hold as equip } from './pack_weapons_6_range.js';
import { laser, player, putItem, RADIUS, ROLES, seconds, setAll } from './chaos_laser_range.js';

// Parede a "flight" metros de voo.
const wallAt = (flight) => (game) => game.wall({ x: [-10, 10], z: [-7 - RADIUS - flight, -6 - RADIUS - flight] });

async function thrown(t, id, build, { health = 200, during = () => {}, wait = 2 } = {}) {
  const game = await laser(t, id);
  build(game);
  game.heal(health);
  game.aim(0, 1.2, -6);
  game.frames(1, { [id]: { fire: true } });
  game.frames(2);
  during(game);
  game.frames(seconds(wait));
  return { ...game, lost: health - game.health() };
}

const slams = (game) => damagesOf(game.peers[0], 'Raio do Caos');

const SURFACES = [
  ['parede', wallAt(10)],
  ['borda da arena', () => {}],
  ['caixa', (game) => game.wall({ x: [-3, 3], y: [0, 1.2], z: [-18, -16] })],
  ['rampa', (game) => game.peers.forEach((peer) => peer.game.world.ramps.push(
    { minX: -4, maxX: 4, minZ: -20, maxZ: -16, yLow: 0, yHigh: 3, dir: '+z' }))],
  ['Muro Instantâneo', (game) => putItem(game, 'instant_wall', 0, -16)],
];

for (const [role, id] of ROLES) {
  for (const [name, build] of SURFACES) {
    test(`T-59 comp. 4: a batida em ${name} depois do raio do ${role} fere, uma vez só`, async (t) => {
      const game = await thrown(t, id, build);
      assert.ok(game.lost >= 30 && game.lost <= 60, `perdeu ${game.lost}`);
      assert.equal(slams(game).length, 1);
    });
  }

  test(`T-59 comp. 4: a batida no teto depois do raio do ${role} fere`, async (t) => {
    const game = await laser(t, id);
    game.wall({ x: [-10, 10], y: [10, 11], z: [-29, -3] });
    game.put(game.targetId, 0, -6, 3);
    game.heal(200);
    game.aim(0, 4.5, -6);
    game.frames(1, { [id]: { fire: true } });
    game.frames(seconds(2));
    assert.ok(200 - game.health() >= 30, `perdeu ${200 - game.health()}`);
  });

  for (const [flight, low, high] of [[2.5, 0, 0], [3.6, 30, 34], [11.5, 35, 55], [22, 60, 60]]) {
    test(`T-59 comp. 4: batida do ${role} depois de ${flight} m tira de ${low} a ${high}`, async (t) => {
      const game = await thrown(t, id, wallAt(flight));
      assert.ok(game.lost >= low && game.lost <= high, `perdeu ${game.lost}`);
    });
  }

  test(`T-59 comp. 4: um pulso novo com o rival livre começa outro voo do ${role}`, async (t) => {
    const game = await thrown(t, id, wallAt(10), { health: 300 });
    game.put(game.targetId, 0, -6);
    game.aim(0, 1.2, -6);
    game.frames(1, { [id]: { fire: true } });
    game.frames(seconds(2));
    assert.equal(slams(game).length, 2);
  });

  test(`T-59 comp. 4: bater mais de 1,5 s depois do pulso do ${role} não fere`, async (t) => {
    const game = await laser(t, id);
    for (const peer of game.peers) {
      peer.game.world.colliders.splice(0, 4);
      peer.game.mapData.size = 600;
    }
    game.frames(1, { [id]: { fire: true } });
    game.frames(seconds(1.7));
    const rival = player(game.peerOf(game.targetId), game.targetId);
    assert.ok(rival.z < -30, 'controle: não voou');
    game.wall({ x: [-10, 10], z: [rival.z - 3, rival.z - 2] });
    rival.vz = -40;
    game.heal(200);
    game.frames(seconds(0.5));
    assert.equal(game.health(), 200);
  });

  test(`T-59 comp. 6: a eliminação por batida conta para o ${role}, com o nome da arma`, async (t) => {
    const game = await thrown(t, id, wallAt(10), { health: 20 });
    const [death] = sentOf(game.host, MSG.DEATH).filter((msg) => msg.victimId === game.targetId);
    assert.deepEqual([death?.attackerId, death?.weaponName], [id, 'Raio do Caos']);
  });

  for (const [name, values] of [['aliado', { teamId: 'blue' }], ['protegido do respawn',
    { spawnProtectionTimer: 5, hasMovedSinceSpawn: false }]]) {
    test(`T-59 Nunca: quem vira ${name} durante o voo não leva a batida (${role})`, async (t) => {
      const game = await thrown(t, id, wallAt(10), { during: (arena) => {
        assert.ok(arena.body(arena.targetId).z < -6.5, 'controle: não estava em voo');
        if (values.teamId) setAll(arena, id, values);
        setAll(arena, arena.targetId, values);
      } });
      assert.equal(game.lost, 0);
    });
  }

  test(`T-59 comp. 7: com o Escudo de frente para o ${role} não há voo nem batida`, async (t) => {
    const game = await thrown(t, id, (arena) => {
      wallAt(10)(arena);
      equip(arena, arena.targetId, 'melee', 'riot_shield');
      face(arena, arena.targetId, Math.PI);
    });
    assert.equal(game.lost, 0);
    assert.ok(Math.abs(game.body(game.targetId).z + 6) < 0.1);
  });

  test(`T-59 comp. 8: voar e parar em campo aberto, sem bater, não fere (${role})`, async (t) => {
    const game = await thrown(t, id, (arena) => arena.peers.forEach((peer) => {
      peer.game.world.colliders.splice(0, 4);
      peer.game.mapData.size = 600;
    }), { wait: 3 });
    assert.ok(game.body(game.targetId).z < -31, 'controle: não voou');
    assert.equal(game.lost, 0);
  });

  test(`T-59 comp. 10: a batida do ${role} solta faíscas e som em todas as telas, sem objeto novo`, async (t) => {
    // Grava o que cada tela desenha e toca, com a parede a "flight" m.
    const record = async (flight) => {
      const logs = [];
      let objects;
      const count = (arena) => arena.peers.map((peer) => {
        let total = 0;
        for (const scene of new Set([peer.game.scene, peer.game.world.scene])) scene.traverse(() => { total++; });
        return total;
      });
      const game = await thrown(t, id, wallAt(flight), { during: (arena) => {
        objects = count(arena);
        arena.peers.forEach((peer) => {
          const log = { sparks: 0, sounds: new Set() };
          logs.push(log);
          peer.game.world.addImpactSparks = (point) => { if (point.z < -15) log.sparks++; };
          const { audio } = peer.game;
          peer.game.audio = new Proxy({}, { get: (_, key) => (...args) => { log.sounds.add(key); return audio[key](...args); } });
        });
      } });
      return { logs, before: objects, after: count(game) };
    };
    const hit = await record(12);
    assert.deepEqual(hit.logs.map((log) => log.sparks > 0), [true, true]);
    assert.deepEqual(hit.logs.map((log) => log.sounds.size > 0), [true, true], 'sem som');
    assert.deepEqual(hit.after, hit.before);
  });
}

test('T-59 comp. 6: parede que só a tela da vítima tem não gera batida: o host decide', async (t) => {
  const game = await thrown(t, 'a', (arena) => {
    const guest = arena.peers[1];
    guest.game.world.colliders.push({ minX: -10, maxX: 10, minY: 0, maxY: 7, minZ: -17.3, maxZ: -16.3 });
  });
  assert.ok(Math.abs(game.body('b').z + 16) < 0.5, 'controle: a vítima não bateu na tela dela');
  assert.equal(game.lost, 0);
});
