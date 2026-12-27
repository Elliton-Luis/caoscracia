// Task 50, comportamentos 3 a 5: o empurrão do tiro.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MSG } from '../src/network/protocol.js';
import { at, FRAME, range, SPOT } from './grenade_range.js';
import { sentOf } from './fake_party_game.js';

const ROLES = [['host', 'a'], ['convidado', 'b']];
const near = (actual, expected, tolerance, label = '') =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label} ${actual}, esperado ${expected} ± ${tolerance}`);

for (const [role, shooterId] of ROLES) {
  for (const [weaponId, expected] of [['ak47', 11.9], ['smg', 3.85]]) {
    test(`T-50 comp. 3: o tiro de ${weaponId} do ${role} dá ${expected} m/s na direção do tiro, com 20% para cima`, async (t) => {
      const game = await range(t, { shooterId, weaponId });
      game.spawn('frag');
      game.fire();
      const grenade = game.get(game.host);
      near(game.speed(), expected, 0.3, 'velocidade');
      assert.ok(grenade.vz < -0.7 * expected, `vz ${grenade.vz}`);
      near(grenade.vx, 0, 0.1 * expected, 'vx');
      assert.ok(grenade.vy + game.shotGravity >= 0.2 * expected - 0.05, `vy ${grenade.vy}`);
    });
  }

  for (const [edge, offset, sign] of [['esquerda', -0.2, 1], ['direita', 0.2, -1]]) {
    test(`T-50 comp. 3: o tiro do ${role} na borda ${edge} manda para o lado oposto`, async (t) => {
      const game = await range(t, { shooterId });
      game.spawn('frag');
      game.fire(at(offset));
      assert.ok(sign * game.get(game.host).vx > 2, `vx ${game.get(game.host).vx}`);
    });
  }
}

test('T-50 comp. 3: o tiro na borda de cima ainda dá 20% para cima', async (t) => {
  const game = await range(t);
  game.spawn('frag');
  game.fire(at(0, 0.2));
  assert.ok(game.get(game.host).vy + game.shotGravity >= 0.2 * 11.9 - 0.05, `vy ${game.get(game.host).vy}`);
});

test('T-50 comp. 4: os tiros somam e a velocidade para em 26 m/s', async (t) => {
  const game = await range(t);
  game.spawn('frag');
  const after = [];
  let velocity = { vx: 0, vy: 0, vz: 0 };
  for (let shot = 0; shot < 4; shot++) {
    game.hold(SPOT);
    for (const peer of game.peers) Object.assign(game.get(peer), velocity);
    game.fire();
    const { vx, vy, vz } = game.get(game.host);
    velocity = { vx, vy: vy + game.shotGravity, vz };
    after.push(game.speed());
    game.step(10, () => game.hold(SPOT));
  }
  near(after[0], 11.9, 0.3, '1º tiro');
  assert.ok(after[1] > 21 && after[1] <= 26.01, `2º tiro ${after[1]}`);
  for (const value of after.slice(2)) near(value, 26, 0.3, 'limite');
});

test('T-50 comp. 5: o empurrão não muda o pavio', async (t) => {
  const game = await range(t);
  game.spawn('frag');
  const before = game.peers.map((peer) => game.get(peer).fuse);
  game.fire();
  assert.ok(game.speed() > 5);
  near(game.get(game.host).fuse, before[0] - FRAME, 1e-9, 'host');
  near(game.get(game.guest).fuse, before[1], 1e-9, 'convidado');
});

test('T-50 comp. 5: a Molotov empurrada quebra no primeiro contato', async (t) => {
  const game = await range(t);
  game.spawn('molotov');
  game.fire();
  game.step(20);
  assert.equal(sentOf(game.host, MSG.GRENADE_EXPLODE).length, 0, 'quebrou no ar');
  let bounced = false;
  let falling = false;
  game.step(90, () => {
    const g = game.get(game.host);
    if (!g) return;
    if (g.vy < -1) falling = true;
    else if (falling && g.vy > 0) bounced = true;
  });
  assert.equal(game.explosions().length, 1);
  assert.equal(bounced, false, 'quicou em vez de quebrar');
  assert.ok(game.explosions()[0].point.y < 0.2);
});
