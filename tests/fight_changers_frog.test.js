// Task 65, Pistola Sapo (comportamentos 1 a 3 e 13). O atirador está em [0, 0] e o rival em [0, -6].
import assert from 'node:assert/strict';
import test from 'node:test';
import { listing } from './fight_changers_listing.js';
import {
  equip, height, lie, openMap, player, putItem, ready, shielded, ROLES, seconds, setAll, shoot, shotsOf,
} from './fight_changers_range.js';
import { drop, rules } from './fake_party_game.js';

const ID = 'frog_pistol';
listing(ID, 'secondary', { slot: 74, name: 'Pistola Sapo', maxRange: 40, magSize: 2, reloadTime: 3 });

const tall = (game) => game.peers.filter((peer) => peer.id !== game.targetId).map((peer) => height(peer, game.targetId));
const assertSize = (game, normal, factor) => tall(game).forEach((value, i) =>
  assert.ok(Math.abs(value / normal[i] - factor) < 0.2 * factor, `altura ${value} de ${normal[i]}, esperado ${factor}x`));

async function frog(t, id, { distance = 6, build = () => {} } = {}) {
  const game = await ready(t, id, ID, distance);
  const normal = tall(game);
  build(game);
  shoot(game);
  return { ...game, normal };
}

// Maior altura de um pulo e a distância andada em 1 s, na máquina de "id".
function jump(game, id) {
  let top = 0;
  game.frames(1, { [id]: { jump: true, manualJump: true } });
  game.frames(seconds(1.5), {}, () => { top = Math.max(top, game.body(id).y); });
  return top;
}

function walk(game, id) {
  const { x, z } = game.body(id);
  game.frames(seconds(1), { [id]: { moveZ: 1 } });
  return Math.hypot(game.body(id).x - x, game.body(id).z - z);
}

for (const [role, id] of ROLES) {
  test(`T-65 comp. 1: o ${role} transforma o rival em sapo de metade do tamanho, sem dano, por 4 s`, async (t) => {
    const game = await frog(t, id);
    assertSize(game, game.normal, 0.5);
    assert.equal(game.health(), 100);
    game.frames(seconds(3));
    assertSize(game, game.normal, 0.5);
    game.frames(seconds(1));
    assertSize(game, game.normal, 1);
  });

  test(`T-65 comp. 2: o sapo do ${role} pula 2,5 vezes mais alto e anda igual`, async (t) => {
    const before = await ready(t, id, ID);
    const [high, far] = [jump(before, before.targetId), walk(before, before.targetId)];
    before.put(before.targetId, 0, -6);
    before.frames(5);
    before.aim(0, 1, -6);
    shoot(before);
    const ratio = jump(before, before.targetId) / high;
    assert.ok(ratio > 2.1 && ratio < 2.9, `pulo ${ratio}x`);
    before.put(before.targetId, 0, -6);
    before.frames(5);
    const walked = walk(before, before.targetId) / far;
    assert.ok(Math.abs(walked - 1) < 0.1, `passo ${walked}x`);
  });

  for (const frogged of [false, true]) {
    test(`T-65 comp. 2: ${frogged ? 'o sapo' : 'controle, o rival normal'} do ${role} ${frogged ? 'não' : ''} atira nem usa granada`, async (t) => {
      const game = await ready(t, id, ID);
      const victim = game.targetId;
      equip(game, victim, 'primary', 'ak47');
      if (frogged) shoot(game);
      game.frames(seconds(0.5), { [victim]: { fire: true } });
      game.peerOf(victim).game.input.onGrenadePressed('frag');
      game.frames(seconds(0.3));
      const thrown = game.peers[0].game.world.grenades.size;
      if (frogged) assert.deepEqual([shotsOf(game, victim), thrown], [0, 0]);
      else assert.ok(shotsOf(game, victim) > 0 && thrown > 0, `controle: ${shotsOf(game, victim)}, ${thrown}`);
    });

    test(`T-65 comp. 2: ${frogged ? 'o sapo' : 'controle, o rival normal'} do ${role} ${frogged ? 'não' : ''} golpeia`, async (t) => {
      const game = await ready(t, id, ID, 2);
      const victim = game.targetId;
      equip(game, victim, 'melee', 'knife');
      if (frogged) shoot(game);
      game.aim(0, 1.2, 0, victim);
      game.frames(seconds(1), { [victim]: { fire: true } });
      assert.equal(game.health(id) < 100, !frogged, `vida ${game.health(id)}`);
    });
  }

  test(`T-65 comp. 2: a tela do sapo do ${role} diz que é sapo e quanto falta`, async (t) => {
    const game = await ready(t, id, ID);
    const log = game.peerOf(game.targetId).ui;
    const start = log.length;
    shoot(game, 1.5);
    const told = log.slice(start).filter(([name, ...args]) => /frog|sapo/i.test(`${name} ${args.join(' ')}`));
    assert.ok(told.length > 0, 'nada na tela fala de sapo');
    assert.ok(told.some(([, ...args]) => args.some((arg) => /[1-4]/.test(String(arg)))), JSON.stringify(told.at(-1)));
  });

  test(`T-65 comp. 3: depois de voltar, o rival do ${role} fica 3 s sem poder virar sapo`, async (t) => {
    const game = await frog(t, id, { build: (arena) => arena.peers.forEach((peer) => rules(peer, 'infinite_ammo')) });
    const again = (wait) => {
      game.frames(seconds(wait));
      game.put(game.targetId, 0, -6);
      game.frames(5);
      game.aim(0, 1, -6);
      shoot(game);
    };
    again(4.5);
    assertSize(game, game.normal, 1);
    again(2.5);
    assertSize(game, game.normal, 0.5);
  });

  test(`T-65 comp. 3: sob teto baixo o sapo do ${role} não volta preso`, async (t) => {
    const game = await frog(t, id);
    const remove = game.wall({ x: [-1, 1], y: [1.2, 7], z: [-7, -5] });
    game.frames(seconds(4.5));
    const body = game.body(game.targetId);
    const under = Math.abs(body.x) < 1.29 && body.z > -7.29 && body.z < -4.71;
    if (under) assertSize(game, game.normal, 0.5);
    remove();
    game.frames(seconds(1));
    assertSize(game, game.normal, 1);
  });

  test(`T-65 Nunca: o sapo do ${role} encostado na parede volta fora dela`, async (t) => {
    const game = await frog(t, id);
    game.wall({ x: [0.22, 3], z: [-8, -4] });
    game.frames(seconds(4.5));
    assertSize(game, game.normal, 1);
    assert.ok(game.body(game.targetId).x <= 0.22 - 0.29, `dentro da parede: ${game.body(game.targetId).x}`);
  });

  for (const [event, happen] of [['a morte', (game) => { game.kill(game.targetId); game.frames(seconds(12)); }],
    ['a troca de mapa', (game) => { game.changeMap(); game.frames(30); }]]) {
    test(`T-65 Nunca: ${event} não deixa sapo (rival do ${role})`, async (t) => {
      const game = await frog(t, id);
      happen(game);
      assert.equal(player(game.host, game.targetId).alive, true);
      assertSize(game, game.normal, 1);
    });
  }

  const refusals = [
    ['o companheiro', (game) => { setAll(game, id, { teamId: 'blue' }); setAll(game, game.targetId, { teamId: 'blue' }); }],
    ['o protegido do respawn', (game) => setAll(game, game.targetId, { spawnProtectionTimer: 9, hasMovedSinceSpawn: false })],
    ['o rival na Bolha', (game) => { putItem(game, 'bubble', 0, -6); game.frames(10); }],
    ['o rival com o Escudo de frente', shielded],
    ['o rival atrás da parede', (game) => game.wall({ z: [-4, -3] })],
  ];
  // Controle das recusas: o "comp. 1", o mesmo tiro sem o impedimento.
  for (const [name, build] of refusals) {
    test(`T-65 comp. 13: o ${role} não transforma ${name}`, async (t) => {
      const game = await frog(t, id, { build });
      assertSize(game, game.normal, 1);
    });
  }

  for (const [meters, turns] of [[38, true], [45, false]]) {
    test(`T-65 tabela: a Pistola Sapo do ${role} ${turns ? '' : 'não '}alcança ${meters} m`, async (t) => {
      const game = await frog(t, id, { distance: meters, build: openMap });
      assertSize(game, game.normal, turns ? 0.5 : 1);
    });
  }
}

for (const [meters, turns] of [[6, true], [45, false]]) {
  test(`T-65 Nunca: convidado diz que o rival está a 6 m e o host o vê a ${meters} m`, async (t) => {
    const game = await ready(t, 'b', ID, meters);
    openMap(game);
    const normal = tall(game);
    const tell = lie(game, 'a', { x: 0, y: 0, z: -6 });
    game.aim(0, 1, -6);
    game.frames(1, { b: { fire: true } }, tell);
    game.frames(seconds(0.5));
    assertSize(game, normal, turns ? 0.5 : 1);
  });
}

test('T-65 Nunca: parede que só o host tem impede o sapo do convidado', async (t) => {
  const game = await frog(t, 'b', { build: (arena) => {
    const { world } = arena.peers[0].game;
    world.colliders.push({ minX: -5, maxX: 5, minY: 0, maxY: 7, minZ: -4, maxZ: -3 });
  } });
  assertSize(game, game.normal, 1);
});

test('T-65 Nunca: o convidado sapo que sai da partida não deixa corpo', async (t) => {
  const game = await frog(t, 'a');
  drop(game.host, 'b');
  // Só o host anda: o convidado saiu.
  for (let i = 0; i < 5; i++) game.host.game._fixedUpdate(1 / 64);
  assert.equal(game.host.game.players.has('b'), false);
});
