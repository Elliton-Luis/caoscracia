// Task 70, Granada Troca-Troca, no jogo real no host e no convidado.
// Suposição: a explosão chega por GRENADE_EXPLODE { grenadeType: 'swap_grenade', point }.
import assert from 'node:assert/strict';
import test from 'node:test';
import { FlagRound } from '../src/flag_mode.js';
import { MSG } from '../src/network/protocol.js';
import { sentOf } from './fake_party_game.js';
import { exists, listing, utility } from './util70_range.js';

const ID = 'swap_grenade';
listing(ID, 'Granada Troca-Troca', 30);
const START = { x: 0, z: 10 };
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Um primeiro arremesso sem rival mede onde a granada explode; o segundo usa o ponto.
async function aimed(t, owner = 'a') {
  exists(ID);
  const game = await utility(t, { shooterId: owner });
  game.infinite();
  const rival = owner === 'a' ? 'b' : 'a';
  const booms = () => sentOf(game.host, MSG.GRENADE_EXPLODE).filter((msg) => msg.grenadeType === ID);
  const lob = () => {
    const known = booms().length;
    game.toss(ID, { by: owner, from: [START.x, START.z] });
    assert.ok(game.until(() => booms().length > known, 8, () => game.mirror()) !== null, 'não explodiu');
    game.wait(0.4);
    return booms().at(-1).point;
  };
  const spot = lob();
  // Arremessa com o rival a (dx, dz) da explosão; "before" roda com a granada no ar.
  const swap = ({ dx = 2, dz = 0, before = () => {} } = {}) => {
    game.stand(rival, spot.x + dx, spot.z + dz);
    game.stand(owner, START.x, START.z);
    game.wait(0.3);
    const known = booms().length;
    game.toss(ID, { by: owner, from: [START.x, START.z] });
    before();
    assert.ok(game.until(() => booms().length > known, 8, () => game.mirror()) !== null, 'não explodiu');
    game.wait(0.4);
    return { x: spot.x + dx, z: spot.z + dz };
  };
  return { ...game, rival, spot, swap, booms };
}
const unchanged = (game, owner, was) => {
  assert.ok(flat(game.own(owner), START) < 0.5, 'quem jogou saiu do lugar');
  assert.ok(flat(game.own(game.rival), was) < 0.5, 'o rival saiu do lugar');
};

for (const [owner, role] of [['a', 'host'], ['b', 'convidado']]) {
  test(`T-70 Troca: o ${role} troca de lugar com o rival, nas duas telas, sem dano e cada um com o seu olhar`, async (t) => {
    const game = await aimed(t, owner);
    game.own(game.rival).yaw = 2;
    const was = game.swap({ before: () => { game.own(owner).yaw = 1; } });
    for (const peer of game.peers) {
      const at = (id) => peer.game.players.get(id);
      assert.ok(flat(at(owner), was) < 1, `${peer.id}: dono em ${at(owner).x}, ${at(owner).z}`);
      assert.ok(flat(at(game.rival), START) < 1, `${peer.id}: rival em ${at(game.rival).x}, ${at(game.rival).z}`);
    }
    assert.deepEqual([game.own(owner).yaw, game.own(game.rival).yaw], [1, 2]);
    assert.deepEqual([game.health('a'), game.health('b')], [100, 100]);
    const speed = game.own(game.rival);
    assert.ok(Math.hypot(speed.vx ?? 0, speed.vz ?? 0) < 0.5, 'manteve a velocidade');
  });
}

test('T-70 Troca Nunca: o host aceita a posição nova do convidado e recusa a antiga', async (t) => {
  const game = await aimed(t, 'a');
  let old = null;
  const was = game.swap({ before: () => {
    game.guest.game.net.broadcastState = (msg) => { old ??= structuredClone(msg); game.guest.states.push(structuredClone(msg)); };
    game.wait(0.2);
  } });
  assert.ok(old, 'sem estado do convidado');
  game.host.game._onStateMessage('b', old);
  game.wait(0.3);
  assert.ok(flat(game.host.game.players.get('b'), START) < 1, `voltou para ${was.x}, ${was.z}`);
});

test('T-70 Troca: escolhe o rival vivo mais perto', async (t) => {
  const game = await aimed(t, 'a');
  const was = game.swap({ dx: 2, before: () => game.stand('c', game.spot.x - 4, game.spot.z) });
  assert.ok(flat(game.own('a'), was) < 1);
  assert.ok(flat(game.host.game.players.get('c'), { x: game.spot.x - 4, z: game.spot.z }) < 0.5);
});

const carrier = (game, id) => {
  for (const peer of game.peers) peer.game.flagState = { carrierId: id, position: { x: 25, y: 0, z: 25 }, scores: [] };
  game.host.game.flagRound = new FlagRound({ x: 25, y: 0, z: 25 }, {});
  game.host.game.flagRound.carrierId = id;
};
const BLOCKED = {
  'rival a mais de 5 m': { dx: 6 },
  'rival aliado': { before: (game) => game.teams({ a: 0, b: 0, c: 0 }) },
  'rival protegido': { before: (game) => { for (const p of game.peers) p.game.players.get('b').spawnProtectionTimer = 30; } },
  // O jogo recalcula cloakInvisible a cada passo: a camuflagem vem do aparelho na mão e do prazo.
  'rival camuflado': { before: (game) => {
    for (const peer of game.peers) {
      Object.assign(peer.game.players.get('b'), { weaponId: 'cloak_device', cloakUntil: peer.game._gameTimeMs + 60_000 });
    }
  } },
  'rival com a bandeira': { before: (game) => carrier(game, 'b') },
  'quem jogou com a bandeira': { before: (game) => carrier(game, 'a') },
  'parede entre a explosão e o rival': { dx: 3, before: (game) => {
    for (const peer of game.peers) {
      peer.game.world.colliders.push({ minX: game.spot.x + 1.4, maxX: game.spot.x + 1.6, minY: 0, maxY: 5,
        minZ: game.spot.z - 4, maxZ: game.spot.z + 4 });
    }
  } },
  'o lugar de quem jogou sobre um buraco': { before: (game) => {
    for (const peer of game.peers) {
      peer.game.mapData.groundHoles = [{ minX: START.x - 2, maxX: START.x + 2, minZ: START.z - 2, maxZ: START.z + 2 }];
    }
    for (const peer of game.peers) peer.game.players.get('a').y = 1.5;
  } },
};

for (const [name, { dx, before = () => {} }] of Object.entries(BLOCKED)) {
  test(`T-70 Troca: ${name}, ninguém troca`, async (t) => {
    const game = await aimed(t, 'a');
    const was = game.swap({ dx, before: () => before(game) });
    assert.ok(flat(game.own('b'), was) < 0.6, `rival foi para ${game.own('b').x}, ${game.own('b').z}`);
    assert.ok(flat(game.own('a'), START) < 0.6, `dono foi para ${game.own('a').x}, ${game.own('a').z}`);
  });
}

for (const [owner, role] of [['a', 'host'], ['b', 'convidado']]) {
  test(`T-70 Troca: sem rival, a recarga do ${role} vale 15 s; com rival, 30 s`, async (t) => {
    exists(ID);
    const game = await utility(t, { shooterId: owner });
    const peer = game.peerOf(owner);
    const left = () => game.cooldown(ID, peer);
    game.toss(ID, { by: owner, from: [START.x, START.z] });
    game.wait(6);
    assert.ok(left() > 0 && left() <= 10, `${left()} s depois de 6 s sem rival`);
    game.wait(10);
    assert.ok(!(left() > 0), 'não recarregou em 16 s');
  });
}

test('T-70 Troca Nunca: quem morre com a granada no ar não troca', async (t) => {
  const game = await aimed(t, 'b');
  const was = game.swap({ before: () => game.host.game._hostProcessHit('a', 'b', 999, false, false, 'ak47') });
  assert.ok(flat(game.own('a'), was) < 0.6);
});

test('T-70 Troca forjado: a explosão mandada pelo convidado não troca ninguém', async (t) => {
  exists(ID);
  const game = await utility(t, { shooterId: 'b' });
  game.stand('a', 0, -4);
  game.stand('b', 0, 10);
  game.host.game._onEventMessage('b', { type: MSG.GRENADE_EXPLODE, id: 'x', grenadeType: ID, shooterId: 'b',
    point: { x: 0, y: 0, z: -4 } });
  game.wait(0.5);
  assert.ok(flat(game.own('a'), { x: 0, z: -4 }) < 0.5);
  assert.ok(flat(game.own('b'), { x: 0, z: 10 }) < 0.5);
});

for (const [name, infinite, throws] of [['fazem uma troca só', false, 1], ['valem os dois com munição infinita', true, 2]]) {
  test(`T-70 Troca forjado: dois arremessos seguidos do convidado ${name}`, async (t) => {
    const game = await aimed(t, 'b');
    if (!infinite) for (const peer of game.peers) peer.game._chaosEffects = {};
    // Meia recarga desde o arremesso que mediu o ponto.
    game.wait(16);
    const wire = game.captured();
    const was = game.swap({ before: () => {
      assert.equal(wire.kept.length, 1, 'o convidado não mandou o arremesso');
      // Um segundo depois: o intervalo curto entre arremessos de qualquer utilitária já passou.
      game.wait(1);
      // Outro id: o host não pode recusar só por ser um pedido repetido.
      wire.send({ ...wire.kept[0], id: 'gr-b-99' });
    } });
    game.wait(5);
    // A primeira explosão mediu o ponto; as outras são destes arremessos.
    assert.equal(game.booms().length - 1, throws, `${game.booms().length - 1} explosões`);
    if (!infinite) assert.ok(flat(game.own('b'), was) < 1, `quem jogou em ${game.own('b').x}, ${game.own('b').z}`);
  });
}
