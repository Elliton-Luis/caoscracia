// Task 72: o tiro da Pistola Clarão explode onde para. Sem outro aviso, a parede em z = -12 para o tiro em P.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS } from '../src/config.js';
import { grenade } from './chaos_laser_range.js';
import { equip, putItem, ready, ROLES, seconds, setAll } from './fight_changers_range.js';
import { inject, recorded, shotMessage } from './pack_weapons_1_range.js';
import { run } from './task67_range.js';

const P = { x: 0, y: 1.6, z: -12 };
const white = (peer) => peer.ui.filter(([name]) => name === 'setFlashBlind').at(-1)?.[1] ?? 0;
// Põe o rival a "meters" de P, à vista; "off" é quanto o olhar dele se afasta de P, em graus.
function stand(game, meters, off = 0) {
  const x = 0.8 * meters;
  const z = P.z + 0.6 * meters;
  game.put(game.targetId, x, z);
  setAll(game, game.targetId, { yaw: Math.atan2(x - P.x, z - P.z) + (off * Math.PI) / 180 });
}

async function burst(t, id, { meters = 2, off = 0, wall = true, build = () => {} } = {}) {
  const game = await ready(t, id, 'flash_pistol');
  if (wall) game.wall({ z: [-13, -12] });
  stand(game, meters, off);
  build(game);
  game.aim(P.x, P.y, P.z);
  const victim = game.peerOf(game.targetId);
  return { ...game, victim, shoot: () => { game.trigger(); game.frames(2); } };
}

// Segundos de tela toda branca, contados pelo desenho; 0 é quem não ficou cego.
function hold(peer, limit = 4) {
  let time = 0;
  while (white(peer) === 1 && time < limit) { run(peer, 50); time += 0.05; }
  return time;
}
const about = (got, want) => assert.ok(Math.abs(got - want) <= 0.15, `${got.toFixed(2)} s, esperado ${want}`);
// Saem os muros da arena: o tiro vai até o fim do alcance.
const open = (game) => game.peers.forEach(({ game: { world, mapData } }) => {
  [world.colliders, world.solidMeshes].forEach((list) => list.splice(0, 4));
  mapData.size = 300; // sem isto o ponto distante sai do mapa
});
test('T-72 comp. 8: o resumo diz que explode, cega em volta e o acerto direto cega mais', () => {
  const { summary } = WEAPONS.flash_pistol;
  for (const word of [/explod/i, /ceg/i, /volta|perto/i, /direto|acert/i, /mais/i]) assert.match(summary, word);
});
for (const [role, id] of ROLES) {
  // [distância até P, desvio do olhar, segundos de branco]
  for (const [meters, off, time] of [[2, 0, 1.5], [3.4, 0, 1.5], [5.25, 0, 1.15], [6.8, 0, 0.83], [2, 55, 1.5],
    [2, 70, 0.4], [2, 180, 0.4], [6, 180, 0.4], [7.5, 0, 0]]) {
    test(`T-72 comp. 2 e 3: tiro do ${role}, rival a ${meters} m e ${off} graus: ${time} s`, async (t) => {
      const game = await burst(t, id, { meters, off });
      game.shoot();
      about(hold(game.victim), time);
      run(game.victim, 1000);
      assert.equal(white(game.victim), 0);
      assert.equal(game.health(), 100, 'a explosão feriu');
    });
  }

  test(`T-72 comp. 3 e 6: o acerto direto do ${role}, de costas, cega 3 s e tira só o dano de hoje`, async (t) => {
    const game = await burst(t, id, { wall: false });
    game.put(game.targetId, 0, -6);
    setAll(game, game.targetId, { yaw: Math.PI });
    game.aim(0, 1, -6);
    game.shoot();
    assert.equal(game.health(), 88);
    about(hold(game.victim), 3);
  });

  test(`T-72 comp. 1: no chão e no fim do alcance o tiro do ${role} também explode`, async (t) => {
    const ground = await burst(t, id, { wall: false });
    ground.floor();
    ground.put(ground.targetId, 2, -6);
    setAll(ground, ground.targetId, { yaw: Math.PI / 2 });
    ground.aim(0, 0, -6);
    ground.shoot();
    assert.ok(hold(ground.victim) > 0.3, 'o tiro no chão não cegou');
    const air = await burst(t, id, { wall: false, build: open });
    air.put(air.targetId, 2, -70);
    setAll(air, air.targetId, { yaw: Math.PI / 2 }); // olha para o ponto
    air.aim(0, 1.6, -70);
    air.shoot();
    assert.ok(hold(air.victim) > 0.3, 'o fim do alcance não cegou');
  });

  test(`T-72 comp. 1: as duas telas veem o clarão branco e ouvem o som onde o ${role} acertou`, async (t) => {
    const game = await burst(t, id, { meters: 12 });
    const logs = game.peers.map((peer) => {
      const log = { world: [], audio: [] };
      peer.game.world = recorded(peer.game.world, log.world);
      peer.game.audio = recorded(peer.game.audio, log.audio);
      return log;
    });
    game.shoot();
    const atPoint = (a) => a && Math.hypot(a.x - P.x, a.y - P.y, a.z - P.z) < 0.6;
    const pale = (c) => [c >> 16, (c >> 8) & 255, c & 255].every((part) => part >= 0xc0);
    for (const [i, log] of logs.entries()) {
      const flash = log.world.some(([, ...args]) => args.some(atPoint) &&
        args.some((a) => pale(typeof a === 'number' ? a : a?.color ?? 0)));
      assert.ok(flash, `sem clarão na tela ${i}`);
      assert.ok(log.audio.some(([name, ...args]) => /flash/i.test(name) && args.some(atPoint)), `sem som na tela ${i}`);
    }
  });

  for (const [name, options] of [
    ['quem está atrás da parede', { build: (game) => game.wall({ x: [0.6, 0.8], z: [-12, -8] }) }],
    ['o rival na Bolha', { meters: 5, build: (game) => { putItem(game, 'bubble', 4, -9); game.frames(10); } }],
    ['o companheiro', { build: (game) => [id, game.targetId].forEach((one) => setAll(game, one, { teamId: 'blue' })) }],
    ['o protegido do respawn', { build: (game) => setAll(game, game.targetId, { spawnProtectionTimer: 30, hasMovedSinceSpawn: false }) }],
    ['o morto', { build: (game) => { game.kill(game.targetId); game.frames(2); } }],
    ['o Escudo virado para a explosão', { build: (game) => { equip(game, game.targetId, 'melee', 'riot_shield'); game.frames(2); } }],
  ]) {
    // Controle: "rival a 2 m e 0 graus: 1.5 s".
    test(`T-72 comp. 2 e 5: o tiro do ${role} não cega ${name}`, async (t) => {
      const game = await burst(t, id, options);
      game.shoot();
      assert.equal(white(game.victim), 0);
    });
  }

  test(`T-72 comp. 5: o Escudo de costas para a explosão não protege do tiro do ${role}`, async (t) => {
    const game = await burst(t, id, { off: 180, build: (arena) => { equip(arena, arena.targetId, 'melee', 'riot_shield'); arena.frames(2); } });
    game.shoot();
    about(hold(game.victim), 0.4);
  });

  test(`T-72 comp. 5: o ${role} não se cega com o próprio tiro aos pés`, async (t) => {
    const game = await burst(t, id, { wall: false });
    game.floor();
    game.aim(0, 0, -1);
    game.shoot();
    assert.equal(white(game.peerOf(id)), 0);
  });

  for (const [name, first, second, time] of [['um curto não encurta o longo', 0, 180, 1.5], ['dois iguais não somam', 0, 0, 1.5],
    ['o longo vale sobre o curto', 180, 0, 1.5]]) {
    test(`T-72 comp. 4: ${name} (${role})`, async (t) => {
      const game = await burst(t, id, { off: first });
      game.shoot();
      game.frames(seconds(1.3)); // a recarga da pistola
      setAll(game, game.targetId, { yaw: Math.atan2(1.6, 1.2) + (second * Math.PI) / 180 });
      game.shoot();
      about(hold(game.victim), time);
    });
  }

  test(`T-72 comp. 6: a explosão do ${role} não empurra o rival nem detona a granada ao lado`, async (t) => {
    const game = await burst(t, id);
    const bomb = grenade(game, { x: -1, y: 1.2, z: -11 });
    const before = { ...game.body(game.targetId) };
    game.shoot(); // o corpo depois do tiro
    const after = game.body(game.targetId);
    assert.ok(Math.hypot(after.x - before.x, after.z - before.z, after.vx, after.vz) < 0.05, 'empurrou');
    assert.ok(bomb.get(), 'a granada sumiu');
  });

  test(`T-72 comp. 9: a explosão do ${role} não desenha nada em quem está camuflado`, async (t) => {
    // A camuflagem de verdade: o aparelho na mão e o prazo, para o quadro seguinte não a tirar.
    const game = await burst(t, id, { build: (arena) => {
      arena.peers.forEach((peer) => peer.game.players.get(arena.targetId).setWeaponModel('cloak_device'));
      setAll(arena, arena.targetId, { cloakInvisible: true, cloakUntil: 1e12 });
    } });
    const calls = [];
    const shooter = game.peerOf(id);
    const person = game.body(game.targetId, shooter);
    shooter.game.world = recorded(shooter.game.world, calls);
    game.shoot();
    assert.equal(person.cloakInvisible, true, 'controle: a camuflagem caiu');
    const onPerson = calls.filter(([name, ...args]) => /^(add|spawn)/.test(name) && args.some((a) => a && Math.hypot(a.x - person.x, a.z - person.z) < 0.5));
    assert.deepEqual(onPerson.map(([name]) => name), []);
  });
}
// O convidado "b" manda o ponto; o host está em "a", o alvo.
for (const [name, claimed, rivalZ, prepare, blinds] of [
  ['um ponto honesto à frente do rival (controle)', -5, -6, () => {}, true],
  ['um ponto do outro lado da parede', -6, -6, (game) => game.wall({ z: [-3.3, -3] }), false],
  ['um ponto além do alcance', -100, -101, open, false],
]) {
  test(`T-72 comp. 7: o host ${blinds ? 'aceita' : 'recusa'} ${name}`, async (t) => {
    const game = await ready(t, 'b', 'flash_pistol');
    prepare(game);
    game.put('a', 1, rivalZ);
    const msg = shotMessage('flash_pistol', null, {}, -claimed);
    msg.pellets[0] = { ...msg.pellets[0], hitPoint: { x: 0, y: 1.6, z: claimed }, hitZone: null };
    inject(game.host, msg, 0, 'b');
    assert.equal(white(game.host) === 1, blinds);
  });
}
test('T-72 comp. 9: a granada de clarão continua com o próprio tempo', async (t) => {
  const game = await burst(t, 'a', { wall: false });
  game.put(game.targetId, 0, -6);
  setAll(game, game.targetId, { yaw: 0 });
  game.host.game._hostDetonateGrenade({ id: 'g', grenadeType: 'flash', shooterId: 'a' }, { x: 0, y: 1.5, z: -7 });
  game.frames(2); // em vista, a granada deixa 1,65 s de branco
  about(hold(game.victim), 1.65);
});
