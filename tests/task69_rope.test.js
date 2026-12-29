// Task 69, comportamento 9: a corda dura 5 s, com ou sem parede no meio. O rival está em [0, -6]; o bloco em x = 14.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS } from '../src/config.js';
import { ready, ROLES, seconds, shoot } from './fight_changers_range.js';

async function tied(t, id, { between = false } = {}) {
  const game = await ready(t, id, 'bungee_gun');
  game.wall({ x: [14, 15], z: [-12, 0] });
  const anchor = { x: 14, y: 1.2, z: -6 };
  const body = () => game.body(game.targetId);
  game.aim(0, 1, -6);
  shoot(game, 0.7);
  game.aim(anchor.x, anchor.y, anchor.z);
  game.frames(1, { [id]: { fire: true } });
  // A corda nasceu agora. A parede entra entre o rival e o ponto.
  if (between) game.wall({ x: [6, 6.3], z: [-12, 0] });
  let age = 1 / 64;
  const until = (second, held = {}, each = () => {}) => {
    game.frames(seconds(second - age), held, each);
    age = second;
  };
  const roped = () => game.peers.map((peer) => game.rope(peer, body(), anchor));
  return { ...game, anchor, body, until, roped };
}

test('T-69 comp. 9: o resumo da Corda diz 5 s', () => {
  assert.match(WEAPONS.bungee_gun.summary, /5 ?s\b/);
});

for (const [role, id] of ROLES) {
  for (const between of [false, true]) {
    const where = between ? 'com parede no meio' : 'sem nada no meio';
    test(`T-69 comp. 9: a corda do ${role} ${where} está viva aos 4,9 s e acabou aos 5,1 s`, async (t) => {
      const game = await tied(t, id, { between });
      const still = () => game.put(game.targetId, 0, -6);
      game.until(2.5, {}, still);
      assert.deepEqual(game.roped(), [true, true], 'cortou cedo');
      game.until(4.9, {}, still);
      assert.deepEqual(game.roped(), [true, true], 'cortou antes de 5 s');
      game.until(5.1, {}, still);
      assert.deepEqual(game.roped(), [false, false], 'passou de 5 s');
    });
  }

  test(`T-69 comp. 9: com parede no meio o rival do ${role} não atravessa nem fica preso`, async (t) => {
    const game = await tied(t, id, { between: true });
    let farthest = 0;
    const watch = () => { farthest = Math.max(farthest, game.body().x); };
    game.until(3, {}, watch);
    assert.ok(farthest > 5, `a corda não puxou: ${farthest}`);
    // Encostado na parede, com a corda viva, ele ainda anda de lado.
    const z = game.body().z;
    game.until(3.6, { [game.targetId]: { moveZ: 1 } }, watch);
    assert.ok(Math.abs(game.body().z - z) > 1, `preso: andou ${Math.abs(game.body().z - z)} m`);
    game.until(4.9, {}, watch);
    assert.ok(farthest <= 5.71, `entrou na parede: ${farthest}`);
    game.until(5.2);
    // Sem a corda, ele se afasta.
    game.put(game.targetId, game.body().x, -6);
    const x = game.body().x;
    game.until(5.8, { [game.targetId]: { moveX: -1 } });
    assert.ok(x - game.body().x > 1, `preso depois da corda: ${x - game.body().x}`);
  });
}
