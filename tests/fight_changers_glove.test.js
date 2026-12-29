// Task 65, Luva de Boxe (comportamentos 10, 11 e 13). Quem bate está em [0, 0], o rival em [0, -5]
// e "c" (que só existe no host) é a outra pessoa.
import assert from 'node:assert/strict';
import test from 'node:test';
import { drop } from './fake_party_game.js';
import { listing } from './fight_changers_listing.js';
import {
  equip, face, lie, peak, player, putItem, ready, ROLES, seconds, setAll, visible,
} from './fight_changers_range.js';

const ID = 'boxing_glove';
listing(ID, 'secondary', { slot: 77, name: 'Luva de Boxe de Mola', damage: 10, maxRange: 6, magSize: 1, reloadTime: 1.2 });

async function boxer(t, id, { meters = 5, build = () => {}, other = null } = {}) {
  const game = await ready(t, id, ID, meters);
  if (other) game.put('c', other.x, other.z);
  build(game);
  game.aim(0, 1, -meters);
  return game;
}

// Dá o soco e acompanha o voo: maior velocidade, tempo atordoado e vidas.
function punch(game, id, time = 2, held = () => {}) {
  const [host] = game.peers;
  const stunned = { [game.targetId]: 0, c: 0 };
  game.frames(1, { [id]: { fire: true } });
  const top = peak(game, game.targetId, time, {}, (i) => {
    for (const key of Object.keys(stunned)) {
      if ((player(host, key).oddStatus.stun ?? 0) > host.game._gameTimeMs) stunned[key] += 1 / 64;
    }
    held(i);
  });
  return { ...top, stunned, health: game.health(), other: game.health('c') };
}

const openMap = (game) => game.peers.forEach((peer) => {
  peer.game.world.colliders.splice(0, 4);
  peer.game.world.solidMeshes.splice(0, 4);
  peer.game.mapData.size = 600;
});

for (const [role, id] of ROLES) {
  test(`T-65 comp. 10: o soco do ${role} joga o rival a 32 m/s para a frente e para cima, com 10 de dano`, async (t) => {
    const game = await boxer(t, id);
    const hit = punch(game, id, 0.3);
    assert.ok(hit.h > 28 && hit.h < 34 && hit.vz < -28 && hit.up > 2, `${hit.h}, ${hit.vz}, ${hit.up}`);
    // 10 antes da escala de 75%.
    assert.ok(hit.health === 92 || hit.health === 93, `vida ${hit.health}`);
  });

  test(`T-65 tabela: o punho do ${role} não chega a 7,5 m`, async (t) => {
    const game = await boxer(t, id, { meters: 7.5 });
    const hit = punch(game, id, 0.5);
    assert.ok(hit.h < 0.2 && hit.health === 100, `${hit.h}, ${hit.health}`);
  });

  test(`T-65 comp. 11: bater na parede atordoa 0,5 s, sem dano extra (${role})`, async (t) => {
    const game = await boxer(t, id, { build: (arena) => arena.wall({ z: [-14, -13] }) });
    const hit = punch(game, id);
    assert.ok(Math.abs(hit.stunned[game.targetId] - 0.5) < 0.12, `atordoado ${hit.stunned[game.targetId]} s`);
    assert.ok(hit.health >= 92, `vida ${hit.health}`);
    assert.ok(game.body(game.targetId).z > -13, 'atravessou a parede');
  });

  test(`T-65 comp. 11: bater em outra pessoa derruba os dois: 0,8 s e 10 de dano cada (${role})`, async (t) => {
    const game = await boxer(t, id, { other: { x: 0, z: -13 }, build: (arena) => arena.wall({ z: [-17, -16] }) });
    const hit = punch(game, id);
    assert.ok(hit.health >= 84 && hit.health <= 86, `rival ${hit.health}`);
    assert.ok(hit.other === 92 || hit.other === 93, `outra pessoa ${hit.other}`);
    for (const [who, value] of Object.entries(hit.stunned)) {
      assert.ok(value > 0.68 && value < 0.95, `${who} atordoado ${value} s: mais de uma batida por voo?`);
    }
  });

  test(`T-65 comp. 11: controle, a outra pessoa fora do caminho não leva nada (${role})`, async (t) => {
    const game = await boxer(t, id, { other: { x: 8, z: -13 } });
    const hit = punch(game, id);
    assert.deepEqual([hit.other, hit.stunned.c], [100, 0]);
  });

  test(`T-65 comp. 11: o companheiro de quem bateu (${role}) não é ferido`, async (t) => {
    const game = await boxer(t, id, { other: { x: 0, z: -13 }, build: (arena) => {
      setAll(arena, id, { teamId: 'blue' });
      setAll(arena, 'c', { teamId: 'blue' });
    } });
    const hit = punch(game, id);
    assert.ok(hit.h > 28, 'controle: o soco não saiu');
    assert.deepEqual([hit.other, hit.stunned.c], [100, 0]);
  });

  test(`T-65 comp. 11: depois de 1,5 s o rival do ${role} não derruba mais ninguém`, async (t) => {
    const game = await boxer(t, id, { build: openMap });
    punch(game, id, 1.7);
    const body = game.body(game.targetId);
    assert.ok(body.z < -8, 'controle: não voou');
    game.put('c', body.x, body.z - 2);
    body.vz = -25;
    game.frames(seconds(0.5));
    assert.equal(game.health('c'), 100);
  });

  test(`T-65 Nunca: o soco do ${role} não põe o rival dentro da parede`, async (t) => {
    const game = await boxer(t, id, { build: (arena) => arena.wall({ z: [-6, -5.4] }) });
    let farthest = 0;
    punch(game, id, 1.5, () => { farthest = Math.min(farthest, game.body(game.targetId).z); });
    assert.ok(farthest >= -5.11, `entrou na parede: ${farthest}`);
  });

  const refusals = [
    ['o companheiro', (game) => { setAll(game, id, { teamId: 'blue' }); setAll(game, game.targetId, { teamId: 'blue' }); }],
    ['o protegido do respawn', (game) => setAll(game, game.targetId,
      { spawnProtectionTimer: 9, hasMovedSinceSpawn: false })],
    ['o rival na Bolha', (game) => { putItem(game, 'bubble', 0, -5); game.frames(10); }],
    ['o rival com o Escudo de frente', (game) => {
      equip(game, game.targetId, 'melee', 'riot_shield');
      face(game, game.targetId, Math.PI);
      game.frames(2);
    }],
    ['o rival atrás da parede', (game) => game.wall({ z: [-3, -2] })],
  ];
  // Controle das recusas: o "comp. 10", o mesmo soco sem o impedimento.
  for (const [name, build] of refusals) {
    test(`T-65 comp. 13: o ${role} não soca ${name}`, async (t) => {
      const game = await boxer(t, id, { build });
      const hit = punch(game, id, 0.5);
      assert.ok(hit.h < 0.2 && hit.health === 100, `${hit.h}, ${hit.health}`);
    });
  }

  for (const [event, happen] of [['a morte do rival', (game) => game.kill(game.targetId)],
    ['a morte de quem bate', (game) => game.kill(id)], ['a troca de mapa', (game) => game.changeMap()]]) {
    test(`T-65 Nunca: ${event} no meio do soco do ${role} não deixa punho`, async (t) => {
      const scene = async (act) => {
        const game = await boxer(t, id, { meters: 20 });
        const rest = visible(game);
        game.frames(1, { [id]: { fire: true } });
        game.frames(3);
        const out = visible(game);
        act(game);
        game.frames(seconds(12));
        return { rest, out, after: visible(game) };
      };
      const quiet = await scene(() => {});
      assert.ok(quiet.out.every((value, i) => value > quiet.rest[i]), `controle: sem punho ${quiet.out} ${quiet.rest}`);
      assert.deepEqual(quiet.after, quiet.rest, 'o punho não voltou');
      const broken = await scene(happen);
      const reference = await boxer(t, id, { meters: 20 });
      happen(reference);
      reference.frames(seconds(12));
      assert.deepEqual(broken.after, visible(reference));
    });
  }
}

for (const [meters, hits] of [[5, true], [12, false]]) {
  test(`T-65 Nunca: o convidado vê o rival a 5 m e o host a ${meters} m: ${hits ? 'acerta' : 'não acerta'}`, async (t) => {
    const game = await boxer(t, 'b', { meters });
    const tell = lie(game, 'a', { x: 0, y: 0, z: -5 });
    game.aim(0, 1, -5);
    game.frames(1, { b: { fire: true } }, tell);
    game.frames(seconds(0.6), {}, tell);
    assert.equal(game.health() < 100, hits, `vida ${game.health()}`);
  });
}

test('T-65 Nunca: quem voa e sai da partida não derruba ninguém', async (t) => {
  const game = await boxer(t, 'a', { other: { x: 0, z: -20 } });
  game.frames(1, { a: { fire: true } });
  game.frames(8);
  drop(game.host, 'b');
  for (let i = 0; i < 100; i++) game.host.game._fixedUpdate(1 / 64);
  assert.equal(game.health('c'), 100);
});
