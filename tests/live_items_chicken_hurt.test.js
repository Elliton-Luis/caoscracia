// Task 54, comportamento 9: a vida da Galinha, de quem é a eliminação e o cacarejo.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { sentOf } from './fake_party_game.js';
import { chickenRange } from './live_items_range.js';

// "b" atira na Galinha enquanto ela corre para ele.
async function chased(t) {
  return chickenRange(t, { shooterId: 'b', b: [0, -20] });
}

test('T-54 comp. 9: com 25 de vida, aguenta 22 de dano e explode no golpe seguinte', async (t) => {
  const game = await chickenRange(t, { shooterId: 'b', prepare: (g) => {
    g.equip('primary', 'smg', 'b');
    g.teams({ a: 0, b: 1, c: 0 });
  }, b: [0, -24] });
  const fire = () => { game.trigger(game.where(), 'b'); game.wait(0.2); };
  fire();
  fire();
  assert.ok(!game.gone(), 'explodiu com 22 de dano');
  const spot = game.where();
  fire();
  assert.ok(game.gone(), 'não explodiu com 33 de dano');
  assert.equal(game.booms().length, 1);
  assert.ok(Math.hypot(game.booms()[0].point.x - spot.x, game.booms()[0].point.z - spot.z) < 2.5, 'explodiu em outro lugar');
});

test('T-54 comp. 9: a eliminação da explosão é de quem matou a Galinha', async (t) => {
  const game = await chased(t);
  const spot = game.where();
  game.heal('c', 1);
  game.stand('c', spot.x + 1, spot.z);
  game.trigger(spot, 'b');
  game.wait(0.3);
  assert.ok(game.gone(), 'o tiro não explodiu a Galinha');
  assert.deepEqual(sentOf(game.host, MSG.DEATH).map((m) => [m.victimId, m.attackerId]), [['c', 'b']]);
});

test('T-54 comp. 9: ela cacareja, e mais depressa perto do alvo, nas duas telas', async (t) => {
  const game = await chickenRange(t, { c: [0, -27] });
  assert.ok(game.until(game.gone, 7) !== null, 'não chegou');
  for (const peer of game.peers) {
    const times = game.clucks(peer);
    const gaps = times.slice(1).map((time, i) => time - times[i]);
    assert.ok(times.length >= 3, `${peer.id}: ${times.length} cacarejos`);
    assert.ok(gaps.at(-1) < gaps[0] - 0.04, `${peer.id}: ${gaps}`);
  }
});
