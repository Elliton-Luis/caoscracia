// Task 54, comportamentos 2 e 3: marca, vida do Boneco e o que ele não é.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ImmortalHunter } from '../src/hunter.js';
import { MSG } from '../src/network/protocol.js';
import { player, sentOf } from './fake_party_game.js';
import { decoyRange } from './live_items_range.js';

const marks = (game) => sentOf(game.host, MSG.WEAPON_EFFECT).filter((m) => m.kind === 'mark');
// Dano que um tiro de 10 do dono causa em "b" agora.
const ownerHit = (game) => {
  game.heal('b');
  game.host.game._hostProcessHit('a', 'b', 10, false, false, 'ak47');
  return 100 - player(game.host, 'b').health;
};

test('T-54 comp. 2: o dono anfitrião vê o rival marcado por 5 s, como na Pistola Carimbo', async (t) => {
  const game = await decoyRange(t);
  game.fireAt('b');
  assert.ok(game.marked('b') > 4000 && game.marked('b') <= 5000, `marca de ${game.marked('b')} ms`);
  assert.equal(marks(game).length, 0, 'a marca saiu do anfitrião');
  assert.equal(ownerHit(game), 27);
});

test('T-54 comp. 2: com um convidado como dono, só ele recebe a marca', async (t) => {
  const game = await decoyRange(t, 'b', 'b');
  game.fireAt('a');
  const sent = game.host.outbox.filter((m) => m.msg.type === MSG.WEAPON_EFFECT && m.msg.kind === 'mark');
  assert.deepEqual(sent.map((m) => [m.to, m.msg.playerId, m.msg.durationMs]), [['b', 'a', 5000]]);
  assert.ok(game.marked('a') > 4000, 'o dono não vê a marca');
  assert.equal(game.marked('a', game.host), 0, 'o rival vê a própria marca');
});

test('T-54 comp. 2: a marca acaba depois de 5 s', async (t) => {
  const game = await decoyRange(t);
  game.fireAt('b');
  assert.ok(game.marked('b') > 0);
  game.wait(5);
  assert.equal(game.marked('b'), 0);
  assert.equal(ownerHit(game), 10);
});

for (const [kind, slot, weapon, distance] of [['golpe', 'melee', 'knife', 1.5], ['projétil', 'primary', 'bazooka', 7]]) {
  test(`T-54 comp. 2: ${kind} do rival também marca`, async (t) => {
    const game = await decoyRange(t);
    game.equip(slot, weapon, 'b');
    game.stand('b', game.decoy.point.x, game.decoy.point.z + distance);
    game.trigger(game.chest, 'b');
    game.wait(1);
    assert.ok(game.marked('b') > 0, 'sem marca');
  });
}

test('T-54 comp. 2: a bazuca que explode no chão a 2,5 m do Boneco não marca o atirador', async (t) => {
  const game = await decoyRange(t);
  const { point } = game.decoy;
  game.equip('primary', 'bazooka', 'b');
  game.stand('b', point.x, point.z + 8);
  game.trigger({ x: point.x + 2.5, y: 0, z: point.z }, 'b');
  game.wait(1);
  const [boom] = game.booms();
  const distance = Math.hypot(boom.point.x - point.x, boom.point.z - point.z);
  assert.ok(distance > 2 && distance < 3, `explodiu a ${distance} m`);
  assert.equal(game.marked('b'), 0);
  assert.equal(ownerHit(game), 10);
});

test('T-54 comp. 2: o dono não fere o próprio Boneco', async (t) => {
  const game = await decoyRange(t, 'a');
  for (let i = 0; i < 4; i++) game.fireAt('a');
  assert.ok(game.alive(game.decoy));
  assert.equal(game.marked('a'), 0);
});

test('T-54 comp. 2: o companheiro não fere o Boneco', async (t) => {
  const game = await decoyRange(t);
  game.teams({ a: 0, b: 0, c: 1 });
  for (let i = 0; i < 4; i++) game.fireAt('b');
  assert.ok(game.alive(game.decoy));
  assert.equal(game.marked('b'), 0);
});

test('T-54 comp. 2: com 60 de vida, aguenta 56 de dano e some no golpe seguinte, sem explosão', async (t) => {
  const game = await decoyRange(t);
  game.equip('secondary', 'mark_pistol', 'b');
  game.fireAt('b');
  game.fireAt('b');
  assert.ok(game.alive(game.decoy), 'sumiu com 56 de dano');
  game.stand('c', game.decoy.point.x + 1, game.decoy.point.z);
  game.fireAt('b');
  game.wait(2);
  assert.ok(!game.alive(game.decoy), 'não sumiu com 84 de dano');
  assert.equal(game.booms().length, 0);
  assert.equal(game.hurt('c'), 0);
});

test('T-54 comp. 3: o Boneco não é jogador, não entra no placar e não dá ponto', async (t) => {
  const game = await decoyRange(t);
  assert.equal(game.host.game.players.size, 3);
  game.fireAt('b');
  game.fireAt('b');
  game.wait(2);
  assert.ok(!game.alive(game.decoy));
  assert.equal(game.host.game.players.size, 3);
  assert.equal(player(game.host, 'b').kills, 0);
  assert.equal(sentOf(game.host, MSG.DEATH).length, 0);
});

test('T-54 comp. 3: o Caçador ignora o Boneco e vai atrás de gente', async (t) => {
  const game = await decoyRange(t);
  const { point } = game.decoy;
  const hunter = new ImmortalHunter(game.host.game.scene, { x: point.x, y: 0, z: point.z - 4 });
  game.host.game.world.hunter = hunter;
  game.park();
  game.stand('c', point.x, point.z - 18);
  hunter.wakeTime = 0;
  game.wait(1.5);
  assert.ok(hunter.z < point.z - 5, `foi para o Boneco: z=${hunter.z}`);
});

test('T-54 decisões: o Boneco dura 15 s', async (t) => {
  const game = await decoyRange(t);
  game.wait(14);
  assert.ok(game.alive(game.decoy), 'sumiu antes');
  game.wait(1.5);
  assert.ok(!game.alive(game.decoy), 'não sumiu');
});
