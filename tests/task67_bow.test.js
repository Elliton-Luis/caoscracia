// Task 67: a flecha guiada do Arco Composto (itens A a G; a Besta e o resumo estão em near_miss.test.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS } from '../src/config.js';
import { MSG } from '../src/network/protocol.js';
import { Weapon } from '../src/weapon.js';
import { connect, match, place, player, sentOf } from './fake_party_game.js';
import { duel, ROLES } from './pack_weapons_1_range.js';

// Segura "frames" quadros e solta, com a mira a "side" metros do eixo do rival.
async function loose(t, id, { frames = 60, side, height = 1, distance = 10 }) {
  const game = await duel(t, id, 'compound_bow', { distance });
  game.aim(side, height, -distance);
  game.play(true, frames);
  game.play(false, 3);
  assert.equal(game.times.length, 1, 'controle: não atirou');
  return { ...game, lost: 100 - game.health() };
}

// O corpo tem 0,3 m de raio. A 10 m, a mira a "side" do eixo passa a cerca de side - 0,31 m do corpo.
for (const [role, id] of ROLES) {
  test(`T-67 A: a flecha do ${role} que passa a 1,1 m do corpo acerta o corpo`, async (t) => {
    const game = await loose(t, id, { side: 1.38 });
    assert.ok(Math.abs(game.lost - 66) <= 1, `perdeu ${game.lost}`);
    const [{ pellets }] = game.shots();
    assert.deepEqual([pellets[0].hitZone, pellets[0].isHead], ['body', false]);
  });

  test(`T-67 A: a flecha do ${role} que passa a 1,3 m do corpo erra`, async (t) => {
    assert.equal((await loose(t, id, { side: 1.66 })).lost, 0);
  });

  test(`T-67 D: a mira certa na cabeça do ${role} continua a acertar a cabeça`, async (t) => {
    const game = await loose(t, id, { side: 0, height: 1.7 });
    const [{ pellets }] = game.shots();
    assert.deepEqual([pellets[0].hitZone, pellets[0].isHead], ['head', true]);
    assert.ok(game.lost > 90, `perdeu ${game.lost}`);
  });

  test(`T-67 F: o tiro certeiro do ${role} no camuflado continua a acertar`, async (t) => {
    const game = await duel(t, id, 'compound_bow', { distance: 10 });
    for (const peer of game.peers) Object.assign(player(peer, game.targetId), { cloakInvisible: true });
    game.play(true, 60);
    game.play(false, 3);
    assert.ok(game.health() < 100, 'o camuflado não levou o tiro');
  });

  for (const [frames, damage] of [[1, 17], [29, 41], [60, 66]]) {
    test(`T-67 comp. 2: o raspão do ${role} com ${frames} quadros de carga tira ${damage}`, async (t) => {
      const game = await loose(t, id, { side: 1.38, frames });
      assert.ok(Math.abs(game.lost - damage) <= 4, `perdeu ${game.lost}`);
    });
  }

  test(`T-67 comp. 2: o raspão do ${role} perto da cabeça vale o dano do corpo`, async (t) => {
    const game = await loose(t, id, { side: 1.38, height: 1.7 });
    assert.ok(Math.abs(game.lost - 66) <= 1, `perdeu ${game.lost}`);
  });

  for (const [frames, distance, hits] of [[1, 27, true], [1, 36, false], [60, 115, true], [60, 125, false]]) {
    test(`T-67 comp. 2: o raspão do ${role} com ${frames} quadros ${hits ? 'vale' : 'não vale'} a ${distance} m`, async (t) => {
      const game = await loose(t, id, { side: 0.7, frames, distance });
      assert.equal(game.lost > 0, hits, `perdeu ${game.lost}`);
    });
  }
}

// ---- Itens B, C e F: o raio do tiro é dado pelo teste; "a" ou o convidado "e" atiram em +x, de [0, 0]. ----

async function scene(t, role, { bodies, end = { x: 40 }, floor = false, walls = [], weapon = 'compound_bow' }) {
  const host = await match(t);
  const guest = role === 'convidado' ? await connect(t, host, 'e') : null;
  const shooterId = guest ? 'e' : 'a';
  for (const peer of guest ? [host, guest] : [host]) {
    place(peer, shooterId, 0, 0);
    for (const [index, name] of ['b', 'c', 'd'].entries()) {
      place(peer, name, -20 - 5 * index, 20);
      const [x, z, extra = {}] = bodies[name] ?? [];
      if (x === undefined) continue;
      place(peer, name, x, z);
      Object.assign(player(peer, name), extra);
    }
    if (bodies.team) for (const name of [shooterId, 'b']) player(peer, name).teamId = 'blue';
    // O host só aceita o tiro da arma que o convidado tem na mão.
    player(peer, shooterId).setWeaponModel(weapon);
    peer.game.world.getColliders = () => walls;
  }
  const shooter = guest ?? host;
  shooter.game.weapon = new Weapon(WEAPONS[weapon]);
  const eye = player(shooter, shooterId).getEyePosition();
  const hitPoint = { y: floor ? 0 : eye.y, z: 0, ...end };
  shooter.game.weapon.performHitscan = () => [{ hitPoint, hitNormal: floor ? { x: 0, y: 1, z: 0 } : null,
    hitPlayerId: null, hitRocketId: null, isHead: false, hitZone: null, distance: hitPoint.x }];
  shooter.outbox.length = 0;
  shooter.game._performLocalShot();
  const shot = shooter.outbox.find((sent) => sent.msg.type === MSG.SHOT).msg;
  if (guest) host.game._onEventMessage('e', shot);
  const [pellet] = shot.pellets;
  const hurt = ['b', 'c', 'd'].filter((name) => player(host, name).health < 100);
  return { hit: pellet.hitPlayerId, pellet, hurt };
}

const wall = { minX: 9, maxX: 9.2, minY: 0, maxY: 3, minZ: -3, maxZ: 3 };

for (const [role] of ROLES) {
  // [nome, cena, quem leva]
  for (const [name, setup, expected] of [
    ['B: vale o rival mais perto do caminho, e não o mais perto de quem atira',
      { bodies: { b: [8, 1.2], c: [14, 0.5] } }, 'c'],
    ['B: o mais perto do caminho vale também quando está na frente',
      { bodies: { b: [14, 1.2], c: [8, 0.5] } }, 'c'],
    ['B: no empate vale o mais perto do ponto onde a flecha pararia',
      { bodies: { b: [8, 0.9], c: [14, -0.9] }, end: { x: 15 } }, 'c'],
    ['C: a flecha no chão ao lado do rival é guiada', { bodies: { b: [11.2, 0] }, end: { x: 10 }, floor: true }, 'b'],
    ['C: a flecha no chão longe do rival não é guiada', { bodies: { b: [11.8, 0] }, end: { x: 10 }, floor: true }, null],
    ['C: a flecha na parede ao lado do rival é guiada', { bodies: { b: [8.6, 1.2] }, end: { x: 9 }, walls: [] }, 'b'],
    ['C: a parede no meio protege o rival', { bodies: { b: [10, 0] }, end: { x: 9 }, walls: [wall] }, null],
    ['F: o aliado não atrai a flecha', { bodies: { b: [10, 0.9], team: true } }, null],
    ['F: o morto não atrai a flecha', { bodies: { b: [10, 0.9, { alive: false }] } }, null],
    ['F: o camuflado não atrai a flecha', { bodies: { b: [10, 0.9, { cloakInvisible: true }] } }, null],
    ['F: com o camuflado mais perto, a flecha vai para o rival à vista',
      { bodies: { b: [10, 0.5, { cloakInvisible: true }], c: [14, 1.2] } }, 'c'],
  ]) {
    test(`T-67 ${name} (${role})`, async (t) => {
      const result = await scene(t, role, setup);
      assert.equal(result.hit, expected);
      assert.deepEqual(result.hurt, expected ? [expected] : []);
      if (expected) assert.deepEqual([result.pellet.hitZone, result.pellet.isHead], ['body', false]);
    });
  }

  test(`T-67 A: a Besta do ${role} continua com 0,5 m: a 0,9 m do corpo ela erra`, async (t) => {
    assert.equal((await scene(t, role, { bodies: { b: [10, 1.2] }, weapon: 'crossbow' })).hit, null);
    assert.equal((await scene(t, role, { bodies: { b: [10, 0.7] }, weapon: 'crossbow' })).hit, 'b');
  });
}
